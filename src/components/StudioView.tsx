import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Crop,
  Download,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Scan,
  Share2,
  Sliders,
  Trash2,
  Type,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  AVATAR_COLORS,
  CANVAS_BACKDROPS,
  FONT_STYLES,
  PLATFORM_META_MAP,
  PLATFORMS,
} from '../data/presets';
import type { CropMode, PlatformId, SlateDraft, VerifiedBadgeType } from '../types';
import { renderElementToBlob } from '../utils/exportNode';
import { chooseSmartCropForImage, getPlatformMediaRatio } from '../utils/smartCrop';
import { PlatformCardPreview } from './PlatformCardPreview';

interface StudioViewProps {
  draft: SlateDraft;
  onChangeDraft: (updater: (prev: SlateDraft) => SlateDraft) => void;
  onBack: () => void;
  onSaveDraft: (draft: SlateDraft) => void;
  onRefetchUrl: (url: string) => Promise<void>;
  onUploadMedia: (file: File) => void;
  isFetchingUrl: boolean;
  urlError: string | null;
}

type InspectorTab = 'content' | 'style' | 'crop' | 'size';

function getActiveMediaUrl(draft: SlateDraft): string {
  switch (draft.platform) {
    case 'custom':
      return draft.custom.mediaUrl;
    case 'x':
      return draft.x.mediaUrl;
    case 'reddit':
      return draft.reddit.mediaUrl;
    case 'instagram':
      return draft.instagram.mediaMode === 'photo' ? draft.instagram.mediaUrl : '';
    case 'linkedin':
      return draft.linkedin.mediaUrl;
    case 'facebook':
      return draft.facebook.mediaUrl;
    case 'threads':
      return draft.threads.mediaUrl;
    case 'bluesky':
      return draft.bluesky.mediaUrl;
    case 'email':
      return '';
  }
}

function setActiveMediaUrl(draft: SlateDraft, mediaUrl: string): SlateDraft {
  switch (draft.platform) {
    case 'custom':
      return { ...draft, custom: { ...draft.custom, mediaUrl } };
    case 'x':
      return { ...draft, x: { ...draft.x, mediaUrl } };
    case 'reddit':
      return { ...draft, reddit: { ...draft.reddit, mediaUrl } };
    case 'instagram':
      return {
        ...draft,
        instagram: {
          ...draft.instagram,
          mediaUrl,
          mediaMode: mediaUrl ? 'photo' : 'text',
        },
      };
    case 'linkedin':
      return { ...draft, linkedin: { ...draft.linkedin, mediaUrl } };
    case 'facebook':
      return { ...draft, facebook: { ...draft.facebook, mediaUrl } };
    case 'threads':
      return { ...draft, threads: { ...draft.threads, mediaUrl } };
    case 'bluesky':
      return { ...draft, bluesky: { ...draft.bluesky, mediaUrl } };
    case 'email':
      return draft;
  }
}

export const StudioView: React.FC<StudioViewProps> = ({
  draft,
  onChangeDraft,
  onBack,
  onSaveDraft,
  onRefetchUrl,
  onUploadMedia,
  isFetchingUrl,
  urlError,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('content');
  const [exporting, setExporting] = useState<'png' | 'jpeg' | 'copy' | 'share' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [analyzingCrop, setAnalyzingCrop] = useState(false);
  const [urlInput, setUrlInput] = useState(draft.sourceUrl || '');

  useEffect(() => {
    setUrlInput(draft.sourceUrl || '');
  }, [draft.id, draft.sourceUrl]);

  const exportRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const platformMeta = PLATFORM_META_MAP[draft.platform];
  const activeMediaUrl = getActiveMediaUrl(draft);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const readFileAsDataUrl = (file: File, onLoaded: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onLoaded(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRunSmartCrop = async () => {
    if (!activeMediaUrl) return;
    setAnalyzingCrop(true);
    try {
      const targetRatio = getPlatformMediaRatio(draft.platform, draft.custom.mediaAspect);
      const chosen = await chooseSmartCropForImage(activeMediaUrl, targetRatio);
      onChangeDraft((prev) => ({
        ...prev,
        crop: {
          mode: chosen.mode,
          focalX: chosen.focalX,
          focalY: chosen.focalY,
          zoom: chosen.zoom,
        },
      }));
      showToast(
        chosen.didFit ? 'Fitted full image to preserve edges' : 'Auto-cropped to focal subject',
      );
    } finally {
      setAnalyzingCrop(false);
    }
  };

  const handleExport = async (kind: 'png' | 'jpeg' | 'copy' | 'share') => {
    if (!exportRef.current) return;
    setExporting(kind);
    try {
      const format = kind === 'jpeg' ? 'jpeg' : 'png';
      const blob = await renderElementToBlob(exportRef.current, {
        format,
        scale: draft.style.exportScale,
      });

      const filename = `slate-${draft.platform}-${Date.now()}.${format === 'jpeg' ? 'jpg' : 'png'}`;

      if (kind === 'copy') {
        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          showToast('Image copied to clipboard');
        } else {
          throw new Error('Clipboard image copy is not supported in this browser.');
        }
      } else if (kind === 'share') {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `Slate · ${platformMeta.label}`,
          });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Saved framed image');
        }
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Downloaded ${draft.style.exportScale}× ${format.toUpperCase()}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const handleSave = () => {
    onSaveDraft({ ...draft, savedAt: Date.now() });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || isFetchingUrl) return;
    await onRefetchUrl(urlInput.trim());
  };

  const handleAvatarUpload = (file: File) => {
    readFileAsDataUrl(file, (dataUrl) => {
      onChangeDraft((prev) => {
        switch (prev.platform) {
          case 'custom':
            return { ...prev, custom: { ...prev.custom, avatarUrl: dataUrl } };
          case 'x':
            return { ...prev, x: { ...prev.x, avatarUrl: dataUrl } };
          case 'instagram':
            return { ...prev, instagram: { ...prev.instagram, avatarUrl: dataUrl } };
          case 'linkedin':
            return { ...prev, linkedin: { ...prev.linkedin, avatarUrl: dataUrl } };
          case 'facebook':
            return { ...prev, facebook: { ...prev.facebook, avatarUrl: dataUrl } };
          case 'threads':
            return { ...prev, threads: { ...prev.threads, avatarUrl: dataUrl } };
          case 'bluesky':
            return { ...prev, bluesky: { ...prev.bluesky, avatarUrl: dataUrl } };
          default:
            return prev;
        }
      });
    });
  };

  const renderAvatarControls = (
    currentColor: string,
    currentAvatarUrl: string,
    onColorChange: (c: string) => void,
    onClearAvatar: () => void,
  ) => (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Avatar</span>
      <div className="flex flex-wrap items-center gap-2">
        {AVATAR_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onColorChange(c)}
            className={`h-7 w-7 rounded-full border-2 transition-transform ${
              currentColor === c && !currentAvatarUrl
                ? 'scale-110 border-[#111315] dark:border-[#F3F4F6]'
                : 'border-transparent'
            }`}
            style={{ backgroundColor: c }}
            aria-label={`Set avatar color ${c}`}
          />
        ))}
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleAvatarUpload(file);
            e.currentTarget.value = '';
          }}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => avatarInputRef.current?.click()}
          className="rounded-lg border border-[#DCDFE4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111315] hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832]"
        >
          {currentAvatarUrl ? 'Change photo' : 'Upload photo'}
        </button>
        {currentAvatarUrl && (
          <button
            type="button"
            onClick={onClearAvatar}
            className="text-xs text-[#6B7280] hover:text-[#B91C1C] dark:text-[#9CA3AF] dark:hover:text-[#F87171]"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );

  const renderAttachmentControls = () => {
    if (draft.platform === 'email') return null;
    return (
      <div className="space-y-2 border-t border-[#EFEFF2] pt-3 dark:border-[#22262E]">
        <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Attached Image</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => mediaInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCDFE4] bg-white px-3 py-2 text-xs font-medium text-[#111315] hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] min-h-[40px]"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{activeMediaUrl ? 'Replace Image' : 'Attach Image'}</span>
          </button>
          {activeMediaUrl && (
            <button
              type="button"
              onClick={() => onChangeDraft((prev) => setActiveMediaUrl(prev, ''))}
              className="inline-flex items-center justify-center rounded-xl border border-[#E6E8EB] px-3 text-[#5F6670] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:border-[#2A2F38] dark:text-[#9CA3AF] dark:hover:bg-[#2D1619] dark:hover:text-[#F87171] min-h-[40px]"
              aria-label="Remove attached image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderPlatformContentEditor = () => {
    const inputCls =
      'w-full rounded-xl border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111315] placeholder:text-[#8B929E] focus:border-[#111315] focus:outline-none dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] dark:focus:border-[#9CA3AF] min-h-[40px]';
    const areaCls =
      'w-full resize-y rounded-xl border border-[#E2E5EA] bg-white px-3 py-2.5 text-xs leading-relaxed text-[#111315] placeholder:text-[#8B929E] focus:border-[#111315] focus:outline-none dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] dark:focus:border-[#9CA3AF]';

    switch (draft.platform) {
      case 'custom': {
        const c = draft.custom;
        const setCustom = (patch: Partial<typeof c>) =>
          onChangeDraft((prev) => ({ ...prev, custom: { ...prev.custom, ...patch } }));
        return (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Top Label / Eyebrow</span>
              <input
                type="text"
                value={c.eyebrow}
                onChange={(e) => setCustom({ eyebrow: e.target.value })}
                placeholder="Optional tag or domain"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Headline</span>
              <input
                type="text"
                value={c.title}
                onChange={(e) => setCustom({ title: e.target.value })}
                placeholder="Optional bold headline"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Body / Quote</span>
              <textarea
                rows={4}
                value={c.body}
                onChange={(e) => setCustom({ body: e.target.value })}
                placeholder="Write freely — leave blank for a pure photo frame..."
                className={areaCls}
              />
              <span className="block text-[11px] text-[#8B929E] dark:text-[#7B8390]">
                Supports **bold** emphasis. Clear any field to hide it.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Alignment</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#1B1E24]">
                  {(['left', 'center'] as const).map((align) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => setCustom({ align })}
                      className={`rounded-lg py-1.5 text-xs font-medium capitalize transition-colors ${
                        c.align === align
                          ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                          : 'text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {align}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Media Slot</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#1B1E24]">
                  {(['top', 'bottom'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setCustom({ mediaPosition: pos })}
                      className={`rounded-lg py-1.5 text-xs font-medium capitalize transition-colors ${
                        c.mediaPosition === pos
                          ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                          : 'text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {renderAttachmentControls()}

            {c.mediaUrl && (
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Media Crop Shape</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { value: '16 / 10', label: '16:10' },
                      { value: '4 / 3', label: '4:3' },
                      { value: '1 / 1', label: '1:1' },
                      { value: '4 / 5', label: '4:5' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCustom({ mediaAspect: opt.value })}
                      className={`rounded-lg border py-1.5 font-mono text-[11px] font-medium transition-colors ${
                        c.mediaAspect === opt.value
                          ? 'border-[#111315] bg-[#111315] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                          : 'border-[#E6E8EB] bg-white text-[#5F6670] hover:text-[#111315] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between border-t border-[#EFEFF2] pt-3 text-xs font-medium text-[#374151] dark:border-[#22262E] dark:text-[#D1D5DB]">
              <span>Show Author Credit</span>
              <input
                type="checkbox"
                checked={c.showAuthor}
                onChange={(e) => setCustom({ showAuthor: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>

            {c.showAuthor && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Author</span>
                    <input
                      type="text"
                      value={c.author}
                      onChange={(e) => setCustom({ author: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Subtitle</span>
                    <input
                      type="text"
                      value={c.subtitle}
                      onChange={(e) => setCustom({ subtitle: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>
                {renderAvatarControls(
                  c.avatarColor,
                  c.avatarUrl,
                  (col) => setCustom({ avatarColor: col, avatarUrl: '' }),
                  () => setCustom({ avatarUrl: '' }),
                )}
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between border-t border-[#EFEFF2] pt-3 text-xs font-medium text-[#374151] dark:border-[#22262E] dark:text-[#D1D5DB]">
              <span>Show Footer Metadata</span>
              <input
                type="checkbox"
                checked={c.showFooter}
                onChange={(e) => setCustom({ showFooter: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>

            {c.showFooter && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Source / Left</span>
                  <input
                    type="text"
                    value={c.footerLeft}
                    onChange={(e) => setCustom({ footerLeft: e.target.value })}
                    placeholder="Optional"
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Date / Right</span>
                  <input
                    type="text"
                    value={c.footerRight}
                    onChange={(e) => setCustom({ footerRight: e.target.value })}
                    placeholder="Optional"
                    className={inputCls}
                  />
                </label>
              </div>
            )}
          </div>
        );
      }

      case 'x': {
        const t = draft.x;
        const setX = (patch: Partial<typeof t>) =>
          onChangeDraft((prev) => ({ ...prev, x: { ...prev.x, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Display Name</span>
                <input type="text" value={t.name} onChange={(e) => setX({ name: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Handle</span>
                <input type="text" value={t.handle} onChange={(e) => setX({ handle: e.target.value })} className={inputCls} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Verified</span>
                <select
                  value={t.verified}
                  onChange={(e) => setX({ verified: e.target.value as VerifiedBadgeType })}
                  className={inputCls}
                >
                  <option value="blue">Blue Check</option>
                  <option value="gold">Gold Check</option>
                  <option value="none">None</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Timestamp</span>
                <input type="text" value={t.timestamp} onChange={(e) => setX({ timestamp: e.target.value })} className={inputCls} />
              </label>
            </div>
            {renderAvatarControls(
              t.avatarColor,
              t.avatarUrl,
              (c) => setX({ avatarColor: c, avatarUrl: '' }),
              () => setX({ avatarUrl: '' }),
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Post Text</span>
              <textarea rows={4} value={t.body} onChange={(e) => setX({ body: e.target.value })} className={areaCls} />
              <span className="block text-[11px] text-[#8B929E] dark:text-[#7B8390]">
                Supports **bold**, #hashtags, and @mentions.
              </span>
            </label>
            {renderAttachmentControls()}
            <label className="flex cursor-pointer items-center justify-between border-t border-[#EFEFF2] pt-3 text-xs font-medium text-[#374151] dark:border-[#22262E] dark:text-[#D1D5DB]">
              <span>Show Engagement Metrics</span>
              <input
                type="checkbox"
                checked={t.showMetrics}
                onChange={(e) => setX({ showMetrics: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>
            {t.showMetrics && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Replies</span>
                  <input type="text" value={t.replies} onChange={(e) => setX({ replies: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Reposts</span>
                  <input type="text" value={t.reposts} onChange={(e) => setX({ reposts: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Likes</span>
                  <input type="text" value={t.likes} onChange={(e) => setX({ likes: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Views</span>
                  <input type="text" value={t.views} onChange={(e) => setX({ views: e.target.value })} className={inputCls} />
                </label>
              </div>
            )}
          </div>
        );
      }

      case 'reddit': {
        const rd = draft.reddit;
        const setRd = (patch: Partial<typeof rd>) =>
          onChangeDraft((prev) => ({ ...prev, reddit: { ...prev.reddit, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Subreddit</span>
                <input type="text" value={rd.subreddit} onChange={(e) => setRd({ subreddit: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Author</span>
                <input type="text" value={rd.author} onChange={(e) => setRd({ author: e.target.value })} className={inputCls} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Flair</span>
                <input type="text" value={rd.flair} onChange={(e) => setRd({ flair: e.target.value })} placeholder="Optional" className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Time Ago</span>
                <input type="text" value={rd.time} onChange={(e) => setRd({ time: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Post Title</span>
              <input type="text" value={rd.title} onChange={(e) => setRd({ title: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Body</span>
              <textarea rows={4} value={rd.body} onChange={(e) => setRd({ body: e.target.value })} className={areaCls} />
            </label>
            {renderAttachmentControls()}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#EFEFF2] pt-3 dark:border-[#22262E]">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Upvotes</span>
                <input type="text" value={rd.upvotes} onChange={(e) => setRd({ upvotes: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Comments</span>
                <input type="text" value={rd.comments} onChange={(e) => setRd({ comments: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>
        );
      }

      case 'instagram': {
        const ig = draft.instagram;
        const setIg = (patch: Partial<typeof ig>) =>
          onChangeDraft((prev) => ({ ...prev, instagram: { ...prev.instagram, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Username</span>
                <input type="text" value={ig.username} onChange={(e) => setIg({ username: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Location</span>
                <input type="text" value={ig.location} onChange={(e) => setIg({ location: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              <span>Verified Badge</span>
              <input
                type="checkbox"
                checked={ig.verified}
                onChange={(e) => setIg({ verified: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>
            {renderAvatarControls(
              ig.avatarColor,
              ig.avatarUrl,
              (c) => setIg({ avatarColor: c, avatarUrl: '' }),
              () => setIg({ avatarUrl: '' }),
            )}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Visual Mode</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#1B1E24]">
                <button
                  type="button"
                  onClick={() => setIg({ mediaMode: 'photo' })}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    ig.mediaMode === 'photo'
                      ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                      : 'text-[#5F6670] dark:text-[#9CA3AF]'
                  }`}
                >
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => setIg({ mediaMode: 'text' })}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    ig.mediaMode === 'text'
                      ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                      : 'text-[#5F6670] dark:text-[#9CA3AF]'
                  }`}
                >
                  Text Slide
                </button>
              </div>
              {ig.mediaMode === 'text' ? (
                <textarea
                  rows={3}
                  value={ig.slideText}
                  onChange={(e) => setIg({ slideText: e.target.value })}
                  placeholder="Quote or headline on slide..."
                  className={areaCls}
                />
              ) : (
                renderAttachmentControls()
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Likes Label</span>
                <input type="text" value={ig.likes} onChange={(e) => setIg({ likes: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Time Ago</span>
                <input type="text" value={ig.time} onChange={(e) => setIg({ time: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Caption</span>
              <textarea rows={3} value={ig.caption} onChange={(e) => setIg({ caption: e.target.value })} className={areaCls} />
            </label>
          </div>
        );
      }

      case 'linkedin': {
        const li = draft.linkedin;
        const setLi = (patch: Partial<typeof li>) =>
          onChangeDraft((prev) => ({ ...prev, linkedin: { ...prev.linkedin, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Author Name</span>
                <input type="text" value={li.name} onChange={(e) => setLi({ name: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Time</span>
                <input type="text" value={li.time} onChange={(e) => setLi({ time: e.target.value })} className={inputCls} />
              </label>
            </div>
            <div className="grid grid-cols-[1fr_92px] gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Headline</span>
                <input type="text" value={li.headline} onChange={(e) => setLi({ headline: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Degree</span>
                <input type="text" value={li.degree} onChange={(e) => setLi({ degree: e.target.value })} className={inputCls} />
              </label>
            </div>
            {renderAvatarControls(
              li.avatarColor,
              li.avatarUrl,
              (c) => setLi({ avatarColor: c, avatarUrl: '' }),
              () => setLi({ avatarUrl: '' }),
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Post Body</span>
              <textarea rows={4} value={li.body} onChange={(e) => setLi({ body: e.target.value })} className={areaCls} />
              <span className="block text-[11px] text-[#8B929E] dark:text-[#7B8390]">
                Supports **bold** and #hashtags.
              </span>
            </label>
            {renderAttachmentControls()}
            <div className="grid grid-cols-3 gap-2 border-t border-[#EFEFF2] pt-3 dark:border-[#22262E]">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Reactions</span>
                <input type="text" value={li.reactions} onChange={(e) => setLi({ reactions: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Comments</span>
                <input type="text" value={li.comments} onChange={(e) => setLi({ comments: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Reposts</span>
                <input type="text" value={li.reposts} onChange={(e) => setLi({ reposts: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>
        );
      }

      case 'facebook': {
        const fb = draft.facebook;
        const setFb = (patch: Partial<typeof fb>) =>
          onChangeDraft((prev) => ({ ...prev, facebook: { ...prev.facebook, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Page / Author</span>
                <input type="text" value={fb.name} onChange={(e) => setFb({ name: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Timestamp</span>
                <input type="text" value={fb.time} onChange={(e) => setFb({ time: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              <span>Verified Badge</span>
              <input
                type="checkbox"
                checked={fb.verified}
                onChange={(e) => setFb({ verified: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>
            {renderAvatarControls(
              fb.avatarColor,
              fb.avatarUrl,
              (c) => setFb({ avatarColor: c, avatarUrl: '' }),
              () => setFb({ avatarUrl: '' }),
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Post Text</span>
              <textarea rows={3} value={fb.body} onChange={(e) => setFb({ body: e.target.value })} className={areaCls} />
            </label>
            {renderAttachmentControls()}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Link Domain</span>
                <input type="text" value={fb.linkDomain} onChange={(e) => setFb({ linkDomain: e.target.value })} placeholder="Optional" className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Link Headline</span>
                <input type="text" value={fb.linkTitle} onChange={(e) => setFb({ linkTitle: e.target.value })} placeholder="Optional" className={inputCls} />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t border-[#EFEFF2] pt-3 dark:border-[#22262E]">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Reactions</span>
                <input type="text" value={fb.reactions} onChange={(e) => setFb({ reactions: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Comments</span>
                <input type="text" value={fb.comments} onChange={(e) => setFb({ comments: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Shares</span>
                <input type="text" value={fb.shares} onChange={(e) => setFb({ shares: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>
        );
      }

      case 'threads': {
        const th = draft.threads;
        const setTh = (patch: Partial<typeof th>) =>
          onChangeDraft((prev) => ({ ...prev, threads: { ...prev.threads, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Username</span>
                <input type="text" value={th.username} onChange={(e) => setTh({ username: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Time</span>
                <input type="text" value={th.time} onChange={(e) => setTh({ time: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              <span>Verified Badge</span>
              <input
                type="checkbox"
                checked={th.verified}
                onChange={(e) => setTh({ verified: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>
            {renderAvatarControls(
              th.avatarColor,
              th.avatarUrl,
              (c) => setTh({ avatarColor: c, avatarUrl: '' }),
              () => setTh({ avatarUrl: '' }),
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Thread Content</span>
              <textarea rows={4} value={th.body} onChange={(e) => setTh({ body: e.target.value })} className={areaCls} />
            </label>
            {renderAttachmentControls()}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#EFEFF2] pt-3 dark:border-[#22262E]">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Replies</span>
                <input type="text" value={th.replies} onChange={(e) => setTh({ replies: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Likes</span>
                <input type="text" value={th.likes} onChange={(e) => setTh({ likes: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>
        );
      }

      case 'email': {
        return (
          <div className="space-y-4">
            {draft.email.messages.map((msg, idx) => (
              <div
                key={msg.id}
                className="space-y-3 rounded-xl border border-[#E6E8EB] bg-[#FAFAFA] p-3.5 dark:border-[#242830] dark:bg-[#101216]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">
                    Message {idx + 1}
                  </span>
                  {draft.email.messages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          email: {
                            messages: prev.email.messages.filter((m) => m.id !== msg.id),
                          },
                        }))
                      }
                      className="text-xs font-medium text-[#B91C1C] hover:underline dark:text-[#F87171]"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={msg.sender}
                    placeholder="Sender"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        email: {
                          messages: prev.email.messages.map((m) =>
                            m.id === msg.id ? { ...m, sender: e.target.value } : m,
                          ),
                        },
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={msg.time}
                    placeholder="Time"
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        email: {
                          messages: prev.email.messages.map((m) =>
                            m.id === msg.id ? { ...m, time: e.target.value } : m,
                          ),
                        },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <input
                  type="text"
                  value={msg.recipient}
                  placeholder="to me"
                  onChange={(e) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      email: {
                        messages: prev.email.messages.map((m) =>
                          m.id === msg.id ? { ...m, recipient: e.target.value } : m,
                        ),
                      },
                    }))
                  }
                  className={inputCls}
                />
                <div className="flex items-center gap-1.5">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          email: {
                            messages: prev.email.messages.map((m) =>
                              m.id === msg.id ? { ...m, avatarColor: c, avatarUrl: '' } : m,
                            ),
                          },
                        }))
                      }
                      className={`h-6 w-6 rounded-full border-2 ${
                        msg.avatarColor === c
                          ? 'border-[#111315] dark:border-[#F3F4F6]'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Set message ${idx + 1} avatar color`}
                    />
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={msg.body}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      email: {
                        messages: prev.email.messages.map((m) =>
                          m.id === msg.id ? { ...m, body: e.target.value } : m,
                        ),
                      },
                    }))
                  }
                  className={areaCls}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeDraft((prev) => ({
                  ...prev,
                  email: {
                    messages: [
                      ...prev.email.messages,
                      {
                        id: `m-${Date.now()}`,
                        sender: 'Alex',
                        time: '2:15 PM',
                        recipient: 'to Ethan',
                        avatarColor: AVATAR_COLORS[prev.email.messages.length % AVATAR_COLORS.length],
                        avatarUrl: '',
                        body: 'Write your reply here...',
                      },
                    ],
                  },
                }))
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DCDFE4] bg-white py-2.5 text-xs font-medium text-[#111315] hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] min-h-[42px]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Reply Message</span>
            </button>
          </div>
        );
      }

      case 'bluesky': {
        const bs = draft.bluesky;
        const setBs = (patch: Partial<typeof bs>) =>
          onChangeDraft((prev) => ({ ...prev, bluesky: { ...prev.bluesky, ...patch } }));
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Display Name</span>
                <input type="text" value={bs.name} onChange={(e) => setBs({ name: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Handle</span>
                <input type="text" value={bs.handle} onChange={(e) => setBs({ handle: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Timestamp</span>
              <input type="text" value={bs.timestamp} onChange={(e) => setBs({ timestamp: e.target.value })} className={inputCls} />
            </label>
            {renderAvatarControls(
              bs.avatarColor,
              bs.avatarUrl,
              (c) => setBs({ avatarColor: c, avatarUrl: '' }),
              () => setBs({ avatarUrl: '' }),
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Post Text</span>
              <textarea rows={4} value={bs.body} onChange={(e) => setBs({ body: e.target.value })} className={areaCls} />
            </label>
            {renderAttachmentControls()}
            <label className="flex cursor-pointer items-center justify-between border-t border-[#EFEFF2] pt-3 text-xs font-medium text-[#374151] dark:border-[#22262E] dark:text-[#D1D5DB]">
              <span>Show Metrics</span>
              <input
                type="checkbox"
                checked={bs.showMetrics}
                onChange={(e) => setBs({ showMetrics: e.target.checked })}
                className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
              />
            </label>
            {bs.showMetrics && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Reposts</span>
                  <input type="text" value={bs.reposts} onChange={(e) => setBs({ reposts: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Quotes</span>
                  <input type="text" value={bs.quotes} onChange={(e) => setBs({ quotes: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Likes</span>
                  <input type="text" value={bs.likes} onChange={(e) => setBs({ likes: e.target.value })} className={inputCls} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Replies</span>
                  <input type="text" value={bs.replies} onChange={(e) => setBs({ replies: e.target.value })} className={inputCls} />
                </label>
              </div>
            )}
          </div>
        );
      }
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
      {/* Hidden shared media upload input */}
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadMedia(file);
          e.currentTarget.value = '';
        }}
        className="hidden"
      />

      {/* Left / Main Canvas Stage */}
      <section className="flex min-w-0 flex-1 flex-col bg-[#F3F4F6] dark:bg-[#0F1115] lg:min-h-[calc(100vh-64px)]">
        {/* Stage Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E6E8EB] bg-[#FAFAFA] px-3 py-2.5 dark:border-[#1E222A] dark:bg-[#121418] sm:gap-4 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-[#5F6670] transition-colors hover:bg-[#EFEFF2] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:bg-[#1E222A] dark:hover:text-[#F3F4F6] whitespace-nowrap shrink-0 min-h-[40px] sm:gap-2 sm:px-2.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#5F6670] dark:text-[#9CA3AF] sm:gap-2">
            <span className="truncate font-medium text-[#111315] dark:text-[#F3F4F6]">{platformMeta.label}</span>
            <span aria-hidden="true" className="shrink-0">
              ·
            </span>
            <span className="shrink-0 whitespace-nowrap">
              {draft.style.cardTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
            <span className="hidden shrink-0 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden shrink-0 font-mono tabular-nums sm:inline">
              {draft.style.exportScale}× PNG
            </span>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCDFE4] bg-white px-3 py-2 text-xs font-medium text-[#111315] transition-colors hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] whitespace-nowrap shrink-0 min-h-[40px] sm:px-3.5"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Save Draft</span>
                <span className="sm:hidden">Save</span>
              </>
            )}
          </button>
        </div>

        {/* Platform Screen Switcher */}
        <div className="border-b border-[#E6E8EB] bg-white px-3 py-2.5 dark:border-[#1E222A] dark:bg-[#14161A] sm:px-6">
          <div
            role="tablist"
            aria-label="Choose social platform window"
            className="no-scrollbar mx-auto flex max-w-3xl items-center gap-1 overflow-x-auto"
          >
            {PLATFORMS.map((p) => {
              const active = draft.platform === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      platform: p.id as PlatformId,
                    }))
                  }
                  className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[38px] sm:px-3.5 ${
                    active
                      ? 'bg-[#111315] text-white dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                      : 'text-[#5F6670] hover:bg-[#F3F4F6] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:bg-[#1E222A] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {p.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Centered Live Cropped Platform Screen Preview */}
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-6 sm:p-10">
          <div
            className={`w-full ${
              draft.style.aspectRatio === '9-16'
                ? 'max-w-[340px]'
                : draft.style.aspectRatio === '16-9'
                  ? 'max-w-[600px]'
                  : 'max-w-[480px]'
            }`}
          >
            <div className="overflow-hidden rounded-xl border border-[#DCE0E6] shadow-sm dark:border-[#2A2F38]">
              <PlatformCardPreview
                draft={draft}
                exportRef={exportRef}
                interactiveCrop
                onFocalChange={(focalX, focalY) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    crop: {
                      ...prev.crop,
                      mode: 'smart',
                      focalX,
                      focalY,
                    },
                  }))
                }
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-4 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {activeMediaUrl ? (
                <>
                  <span>
                    {draft.crop.mode === 'contain'
                      ? 'Fit mode active'
                      : 'Drag photo inside card to pan crop'}
                  </span>
                  <button
                    type="button"
                    onClick={handleRunSmartCrop}
                    disabled={analyzingCrop}
                    className="inline-flex items-center gap-1.5 font-medium text-[#111315] hover:underline dark:text-[#F3F4F6] whitespace-nowrap shrink-0"
                  >
                    {analyzingCrop ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Scan className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Auto Smart Crop</span>
                  </button>
                </>
              ) : (
                <span>
                  {platformMeta.label} window · Switch platforms above to repurpose instantly
                </span>
              )}
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white shadow-md dark:bg-[#F3F4F6] dark:text-[#0C0D10]"
            >
              {feedback}
            </div>
          )}
        </div>
      </section>

      {/* Right Control Inspector */}
      <aside className="flex w-full flex-col border-t border-[#E6E8EB] bg-white dark:border-[#1E222A] dark:bg-[#14161A] lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:w-[404px] lg:shrink-0 lg:border-t-0 lg:border-l">
        {/* Segmented Tabs */}
        <div className="shrink-0 border-b border-[#E6E8EB] p-3 dark:border-[#1E222A]">
          <div
            role="tablist"
            aria-label="Inspector sections"
            className="grid grid-cols-4 gap-1 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#1B1E24]"
          >
            {(
              [
                { id: 'content', label: 'Content', icon: Type },
                { id: 'style', label: 'Style', icon: Sliders },
                { id: 'crop', label: 'Crop', icon: Crop },
                { id: 'size', label: 'Size', icon: Scan },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] ${
                  activeTab === id
                    ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                    : 'text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 pb-24 sm:p-5 sm:pb-24 lg:pb-6">
          {activeTab === 'content' && (
            <div className="space-y-5">
              {/* Quick Live URL Import */}
              <form onSubmit={handleUrlSubmit} className="space-y-2 border-b border-[#EFEFF2] pb-4 dark:border-[#22262E]">
                <label className="block text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">
                  Fetch Live Post URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="x.com, reddit.com, bsky.app, linkedin..."
                    className="min-w-0 flex-1 rounded-xl border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111315] placeholder:text-[#8B929E] focus:border-[#111315] focus:outline-none dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] dark:focus:border-[#9CA3AF] min-h-[40px]"
                  />
                  <button
                    type="submit"
                    disabled={isFetchingUrl || !urlInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111315] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] disabled:opacity-40 dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    {isFetchingUrl ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Fetch</span>
                  </button>
                </div>
                {urlError && <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{urlError}</p>}
              </form>

              {renderPlatformContentEditor()}
            </div>
          )}

          {activeTab === 'style' && (
            <div className="space-y-6">
              {/* Platform Window Theme */}
              <div>
                <h3 className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">Platform Screen Theme</h3>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {(['light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          style: { ...prev.style, cardTheme: mode },
                        }))
                      }
                      className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors duration-150 min-h-[42px] ${
                        draft.style.cardTheme === mode
                          ? 'border-[#111315] bg-[#111315] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                          : 'border-[#E6E8EB] bg-white text-[#111315] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:border-[#3E4554]'
                      }`}
                    >
                      {mode === 'light' ? 'Light Mode' : 'Dark Mode'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outer Canvas Backdrop */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">Outer Frame Background</h3>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#5F6670] dark:text-[#9CA3AF]">
                    <input
                      type="color"
                      value={
                        draft.style.background.startsWith('#')
                          ? draft.style.background
                          : '#0C0D10'
                      }
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          style: { ...prev.style, background: e.target.value },
                        }))
                      }
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span>Custom</span>
                  </label>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    Solids
                  </span>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {CANVAS_BACKDROPS.filter((bg) => bg.kind === 'solid').map((bg) => {
                      const selected = draft.style.background === bg.value;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              style: { ...prev.style, background: bg.value },
                            }))
                          }
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-1.5 transition-colors duration-150 ${
                            selected
                              ? 'border-[#111315] bg-[#F5F6F8] dark:border-[#F3F4F6] dark:bg-[#232730]'
                              : 'border-[#E6E8EB] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:hover:border-[#3E4554]'
                          }`}
                        >
                          <span
                            className="block h-8 w-full rounded-lg border border-black/10 dark:border-white/10"
                            style={{ background: bg.value }}
                          />
                          <span className="w-full truncate text-center text-[10px] font-medium text-[#5F6670] dark:text-[#9CA3AF]">
                            {bg.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    Gradients
                  </span>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {CANVAS_BACKDROPS.filter((bg) => bg.kind === 'gradient').map((bg) => {
                      const selected = draft.style.background === bg.value;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() =>
                            onChangeDraft((prev) => ({
                              ...prev,
                              style: { ...prev.style, background: bg.value },
                            }))
                          }
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-1.5 transition-colors duration-150 ${
                            selected
                              ? 'border-[#111315] bg-[#F5F6F8] dark:border-[#F3F4F6] dark:bg-[#232730]'
                              : 'border-[#E6E8EB] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:hover:border-[#3E4554]'
                          }`}
                        >
                          <span
                            className="block h-8 w-full rounded-lg border border-black/10 dark:border-white/10"
                            style={{ background: bg.value }}
                          />
                          <span className="w-full truncate text-center text-[10px] font-medium text-[#5F6670] dark:text-[#9CA3AF]">
                            {bg.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Typography */}
              <div>
                <h3 className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">Typography</h3>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {FONT_STYLES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          style: { ...prev.style, fontStyle: f.id },
                        }))
                      }
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors duration-150 min-h-[42px] ${
                        draft.style.fontStyle === f.id
                          ? 'border-[#111315] bg-[#F5F6F8] text-[#111315] dark:border-[#F3F4F6] dark:bg-[#232730] dark:text-[#F3F4F6]'
                          : 'border-[#E6E8EB] bg-white text-[#5F6670] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#9CA3AF] dark:hover:border-[#3E4554]'
                      }`}
                      style={{ fontFamily: f.family }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Geometry Sliders */}
              <div className="space-y-4 border-t border-[#EFEFF2] pt-4 dark:border-[#22262E]">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Card Corner Radius</span>
                    <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                      {draft.style.cornerRadius}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    step={2}
                    value={draft.style.cornerRadius}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        style: {
                          ...prev.style,
                          cornerRadius: Number.parseInt(e.target.value, 10),
                        },
                      }))
                    }
                    className="slate-slider w-full"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Outer Frame Padding</span>
                    <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                      {draft.style.padding}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={56}
                    step={2}
                    value={draft.style.padding}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        style: {
                          ...prev.style,
                          padding: Number.parseInt(e.target.value, 10),
                        },
                      }))
                    }
                    className="slate-slider w-full"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between pt-1 text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                  <span>Soft Window Shadow</span>
                  <input
                    type="checkbox"
                    checked={draft.style.shadow}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        style: { ...prev.style, shadow: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[#111315] dark:accent-[#F3F4F6]"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'crop' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-[#111315] dark:text-[#F3F4F6]">Media & Smart Crop</h2>
                <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Automatically centers the visual focal subject inside attached post media.
                </p>
              </div>

              {draft.platform !== 'email' ? (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#DCDFE4] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111315] hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] min-h-[44px]"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      <span>{activeMediaUrl ? 'Replace Image' : 'Attach Image'}</span>
                    </button>
                    {activeMediaUrl && (
                      <button
                        type="button"
                        onClick={() => onChangeDraft((prev) => setActiveMediaUrl(prev, ''))}
                        className="inline-flex items-center justify-center rounded-xl border border-[#E6E8EB] px-3 text-[#5F6670] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:border-[#2A2F38] dark:text-[#9CA3AF] dark:hover:bg-[#2D1619] dark:hover:text-[#F87171] min-h-[44px]"
                        aria-label="Remove image"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {activeMediaUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={handleRunSmartCrop}
                        disabled={analyzingCrop}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111315] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#272B30] dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white min-h-[44px]"
                      >
                        {analyzingCrop ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Scan className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Run Automated Smart Crop</span>
                      </button>

                      <div>
                        <h3 className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">Crop Mode</h3>
                        <div className="mt-2 grid grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'smart', label: 'Smart' },
                              { id: 'center', label: 'Center' },
                              { id: 'top', label: 'Portrait' },
                              { id: 'contain', label: 'Fit' },
                            ] as Array<{ id: CropMode; label: string }>
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  crop: { ...prev.crop, mode: m.id },
                                }))
                              }
                              className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors min-h-[40px] ${
                                draft.crop.mode === m.id
                                  ? 'border-[#111315] bg-[#111315] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                                  : 'border-[#E6E8EB] text-[#5F6670] hover:text-[#111315] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {draft.crop.mode !== 'contain' && (
                        <div className="space-y-4 border-t border-[#EFEFF2] pt-4 dark:border-[#22262E]">
                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Zoom</span>
                              <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                                {draft.crop.zoom.toFixed(2)}×
                              </span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={2.2}
                              step={0.05}
                              value={draft.crop.zoom}
                              onChange={(e) =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  crop: {
                                    ...prev.crop,
                                    zoom: Number.parseFloat(e.target.value),
                                  },
                                }))
                              }
                              className="slate-slider w-full"
                            />
                          </label>

                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Horizontal Focus</span>
                              <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                                {Math.round(draft.crop.focalX * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.02}
                              value={draft.crop.focalX}
                              onChange={(e) =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  crop: {
                                    ...prev.crop,
                                    mode: 'smart',
                                    focalX: Number.parseFloat(e.target.value),
                                  },
                                }))
                              }
                              className="slate-slider w-full"
                            />
                          </label>

                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Vertical Focus</span>
                              <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                                {Math.round(draft.crop.focalY * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.02}
                              value={draft.crop.focalY}
                              onChange={(e) =>
                                onChangeDraft((prev) => ({
                                  ...prev,
                                  crop: {
                                    ...prev.crop,
                                    mode: 'smart',
                                    focalY: Number.parseFloat(e.target.value),
                                  },
                                }))
                              }
                              className="slate-slider w-full"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              onChangeDraft((prev) => ({
                                ...prev,
                                crop: { mode: 'smart', focalX: 0.5, focalY: 0.5, zoom: 1 },
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset crop</span>
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[#DCDFE4] p-4 text-center text-xs text-[#6B7280] dark:border-[#2E3440] dark:text-[#9CA3AF]">
                      Attach an image or fetch a URL with media to enable automated smart cropping.
                    </p>
                  )}
                </>
              ) : (
                <p className="rounded-xl border border-dashed border-[#DCDFE4] p-4 text-center text-xs text-[#6B7280] dark:border-[#2E3440] dark:text-[#9CA3AF]">
                  Email thread windows are text-focused. Switch to X, Reddit, Instagram, LinkedIn, Facebook, Threads, or Bluesky to attach media.
                </p>
              )}
            </div>
          )}

          {activeTab === 'size' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-[#111315] dark:text-[#F3F4F6]">Canvas Aspect Ratio</h2>
                <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Frame your cropped screen for any feed, story, or square destination.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {ASPECT_RATIOS.map((r) => {
                    const active = draft.style.aspectRatio === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() =>
                          onChangeDraft((prev) => ({
                            ...prev,
                            style: { ...prev.style, aspectRatio: r.id },
                          }))
                        }
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors duration-150 min-h-[60px] ${
                          active
                            ? 'border-[#111315] bg-[#111315] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                            : 'border-[#E6E8EB] bg-white text-[#111315] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:border-[#3E4554]'
                        }`}
                      >
                        <span className="text-xs font-semibold">{r.label}</span>
                        <span
                          className={`mt-1 font-mono tabular-nums text-[10px] ${
                            active
                              ? 'text-white/70 dark:text-[#0C0D10]/70'
                              : 'text-[#8B929E] dark:text-[#7B8390]'
                          }`}
                        >
                          {r.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#EFEFF2] pt-4 dark:border-[#22262E]">
                <h3 className="text-xs font-semibold text-[#111315] dark:text-[#F3F4F6]">Export Resolution</h3>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {([2, 3] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          style: { ...prev.style, exportScale: scale },
                        }))
                      }
                      className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors duration-150 min-h-[42px] ${
                        draft.style.exportScale === scale
                          ? 'border-[#111315] bg-[#111315] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0C0D10]'
                          : 'border-[#E6E8EB] bg-white text-[#111315] hover:border-[#C5CBD3] dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:border-[#3E4554]'
                      }`}
                    >
                      {scale === 2 ? '2× Standard' : '3× Crisp HD'}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#8B929E] dark:text-[#7B8390]">
                  3× exports razor-sharp retina PNGs ready for Instagram, X, LinkedIn, and Reddit.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Export Action Footer */}
        <div className="fixed inset-x-0 bottom-0 z-30 shrink-0 border-t border-[#E6E8EB] bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-[#1E222A] dark:bg-[#14161A]/95 lg:static lg:bg-white lg:p-4 lg:dark:bg-[#14161A]">
          <div className="mx-auto flex max-w-lg items-center gap-2 lg:max-w-none">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('png')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#111315] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#272B30] disabled:opacity-50 dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap min-h-[44px]"
            >
              {exporting === 'png' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('jpeg')}
              className="inline-flex items-center justify-center rounded-xl border border-[#DCDFE4] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111315] transition-colors hover:bg-[#F4F5F7] disabled:opacity-50 dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] whitespace-nowrap shrink-0 min-h-[44px]"
              title="Download high-quality JPEG"
            >
              {exporting === 'jpeg' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <span>JPG</span>
              )}
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('copy')}
              className="inline-flex items-center justify-center rounded-xl border border-[#DCDFE4] bg-white px-3 py-2.5 text-[#111315] transition-colors hover:bg-[#F4F5F7] disabled:opacity-50 dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] shrink-0 min-h-[44px] min-w-[44px]"
              aria-label="Copy image to clipboard"
              title="Copy image to clipboard"
            >
              {exporting === 'copy' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('share')}
              className="inline-flex items-center justify-center rounded-xl border border-[#DCDFE4] bg-white px-3 py-2.5 text-[#111315] transition-colors hover:bg-[#F4F5F7] disabled:opacity-50 dark:border-[#2A2F38] dark:bg-[#1A1D24] dark:text-[#F3F4F6] dark:hover:bg-[#232832] shrink-0 min-h-[44px] min-w-[44px]"
              aria-label="Share framed post"
              title="Share framed post"
            >
              {exporting === 'share' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </aside>
    </main>
  );
};

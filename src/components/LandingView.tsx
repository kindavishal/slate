import React, { useRef, useState } from 'react';
import { ArrowRight, ImagePlus, Link2, Loader2, Trash2, Type } from 'lucide-react';
import { PLATFORM_META_MAP } from '../data/presets';
import type { SlateDraft } from '../types';
import { CrossCarousel } from './CrossCarousel';

interface LandingViewProps {
  isDark: boolean;
  onSubmitUrl: (url: string) => Promise<void>;
  onUploadMedia: (file: File) => void;
  onSubmitText: (text: string, author: string) => void;
  onSelectTemplate: (draft: SlateDraft) => void;
  savedDrafts: SlateDraft[];
  onOpenDraft: (draft: SlateDraft) => void;
  onDeleteDraft: (id: string) => void;
  isFetchingUrl: boolean;
  isAnalyzingImage: boolean;
  urlError: string | null;
  onClearUrlError: () => void;
}

function getDraftSummary(draft: SlateDraft): string {
  switch (draft.platform) {
    case 'custom':
      return draft.custom.title || draft.custom.body || draft.custom.author || 'Custom Frame';
    case 'x':
      return draft.x.body || draft.x.name;
    case 'reddit':
      return draft.reddit.title || draft.reddit.subreddit;
    case 'instagram':
      return draft.instagram.caption || draft.instagram.slideText || draft.instagram.username;
    case 'linkedin':
      return draft.linkedin.body || draft.linkedin.name;
    case 'facebook':
      return draft.facebook.body || draft.facebook.linkTitle || draft.facebook.name;
    case 'threads':
      return draft.threads.body || draft.threads.username;
    case 'email':
      return draft.email.messages[0]?.body || draft.email.messages[0]?.sender || 'Email Thread';
    case 'bluesky':
      return draft.bluesky.body || draft.bluesky.name;
  }
}

export const LandingView: React.FC<LandingViewProps> = ({
  isDark,
  onSubmitUrl,
  onUploadMedia,
  onSubmitText,
  onSelectTemplate,
  savedDrafts,
  onOpenDraft,
  onDeleteDraft,
  isFetchingUrl,
  isAnalyzingImage,
  urlError,
  onClearUrlError,
}) => {
  const [mode, setMode] = useState<'url-media' | 'text'>('url-media');
  const [urlValue, setUrlValue] = useState('');
  const [textValue, setTextValue] = useState('');
  const [authorValue, setAuthorValue] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUrlFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlValue.trim() || isFetchingUrl) return;
    await onSubmitUrl(urlValue.trim());
  };

  const handleTextFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textValue.trim()) return;
    onSubmitText(textValue.trim(), authorValue.trim());
  };

  const handleFileSelection = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) return;
    onUploadMedia(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelection(e.dataTransfer.files);
      return;
    }
    const droppedText = e.dataTransfer.getData('text/plain');
    if (droppedText && /^https?:\/\//i.test(droppedText.trim())) {
      setMode('url-media');
      setUrlValue(droppedText.trim());
      void onSubmitUrl(droppedText.trim());
    }
  };

  return (
    <main className="flex flex-1 flex-col">
      {/* Ultra-Minimal Hero Composer: Strictly Two Options */}
      <section className="mx-auto w-full max-w-2xl px-4 pt-10 pb-6 sm:px-6 sm:pt-16 sm:pb-10">
        <div className="text-center">
          <h1
            className="mx-auto max-w-xl text-3xl font-semibold tracking-tight text-[#111315] dark:text-[#F3F4F6] sm:text-5xl sm:leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Frame any post like it belongs on screen.
          </h1>
          <p className="mx-auto mt-3.5 max-w-md text-sm leading-relaxed text-[#5F6670] dark:text-[#9CA3AF] sm:text-base">
            Paste a link, drop media, or enter text to craft clean cropped social windows with live metadata.
          </p>
        </div>

        {/* Strictly Two-Option Minimal Switcher */}
        <div className="mt-7 flex justify-center sm:mt-8">
          <div
            role="tablist"
            aria-label="Choose input method"
            className="inline-flex items-center gap-1 rounded-xl border border-[#E6E8EB] bg-[#F2F3F5] p-1 dark:border-[#242830] dark:bg-[#14161A]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'url-media'}
              onClick={() => {
                setMode('url-media');
                onClearUrlError();
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] ${
                mode === 'url-media'
                  ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                  : 'text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>URL or Media</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'text'}
              onClick={() => {
                setMode('text');
                onClearUrlError();
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] ${
                mode === 'text'
                  ? 'bg-white text-[#111315] shadow-xs dark:bg-[#232730] dark:text-[#F3F4F6]'
                  : 'text-[#5F6670] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span>Enter Text</span>
            </button>
          </div>
        </div>

        {/* Minimal Composer Surface */}
        <div
          className={`mt-5 rounded-2xl border bg-white p-2 transition-colors duration-150 dark:bg-[#14161A] ${
            isDraggingFile
              ? 'border-[#111315] bg-[#F5F7FA] dark:border-[#F3F4F6] dark:bg-[#1C2028]'
              : 'border-[#E2E5EA] focus-within:border-[#111315] dark:border-[#242830] dark:focus-within:border-[#525A68]'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDraggingFile) setIsDraggingFile(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsDraggingFile(false);
            }
          }}
          onDrop={handleDrop}
        >
          {mode === 'url-media' ? (
            <form
              key="url-media-form"
              onSubmit={handleUrlFormSubmit}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-3">
                <input
                  type="text"
                  inputMode="url"
                  value={urlValue}
                  onChange={(e) => {
                    setUrlValue(e.target.value);
                    if (urlError) onClearUrlError();
                  }}
                  placeholder="Paste an X, Reddit, LinkedIn, Facebook, or web URL..."
                  aria-label="Paste a URL"
                  className="w-full min-w-0 bg-transparent py-2.5 text-sm text-[#111315] placeholder:text-[#8B929E] focus:outline-none dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] sm:text-[15px]"
                />
              </div>

              <div className="flex items-center justify-end gap-1.5 px-1 pb-1 sm:p-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    handleFileSelection(e.target.files);
                    e.currentTarget.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isAnalyzingImage || isFetchingUrl}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#5F6670] transition-colors duration-150 hover:bg-[#F4F5F7] hover:text-[#111315] disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#9CA3AF] dark:hover:bg-[#1F232B] dark:hover:text-[#F3F4F6] whitespace-nowrap shrink-0 min-h-[44px] sm:flex-none"
                  title="Upload screenshot or photo from device"
                >
                  {isAnalyzingImage ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Reading</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      <span>Media</span>
                    </>
                  )}
                </button>
                <button
                  type="submit"
                  disabled={isFetchingUrl || isAnalyzingImage || !urlValue.trim()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#111315] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#272B30] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap shrink-0 min-h-[44px] sm:flex-none"
                >
                  {isFetchingUrl ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Fetching</span>
                    </>
                  ) : (
                    <>
                      <span>Frame</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form
              key="text-form"
              onSubmit={handleTextFormSubmit}
              className="flex flex-col gap-2 p-2"
            >
              <textarea
                rows={3}
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                placeholder="Paste a post, Reddit story, or email replies (separate replies with ---)..."
                aria-label="Enter text to frame"
                className="w-full resize-none bg-transparent px-2 py-1 text-[15px] leading-relaxed text-[#111315] placeholder:text-[#8B929E] focus:outline-none dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280]"
              />
              <div className="flex flex-col gap-2 border-t border-[#F0F1F4] pt-2 dark:border-[#242830] sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="text"
                  value={authorValue}
                  onChange={(e) => setAuthorValue(e.target.value)}
                  placeholder="Optional author or @handle"
                  aria-label="Author or handle"
                  className="w-full min-w-0 bg-transparent px-2 py-2 text-xs text-[#111315] placeholder:text-[#8B929E] focus:outline-none dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] sm:w-64"
                />
                <button
                  type="submit"
                  disabled={!textValue.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111315] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#272B30] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>Frame Post</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </div>

        {urlError && (
          <p role="alert" className="mt-2.5 text-center text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
            {urlError}
          </p>
        )}
      </section>

      {/* Cross-Carousel Showcase directly below the ultra-minimal hero */}
      <CrossCarousel isDark={isDark} onSelectTemplate={onSelectTemplate} />

      {/* Quiet Local Drafts Strip (shown only when user has saved drafts) */}
      {savedDrafts.length > 0 && (
        <section id="drafts" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6">
          <div className="border-t border-[#E6E8EB] pt-8 dark:border-[#1E222A]">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-[#111315] dark:text-[#F3F4F6]">Saved Drafts</h2>
              <span className="font-mono tabular-nums text-xs text-[#8B929E] dark:text-[#7B8390]">
                {savedDrafts.length} {savedDrafts.length === 1 ? 'post' : 'posts'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedDrafts.map((draft) => {
                const meta = PLATFORM_META_MAP[draft.platform];
                const summary = getDraftSummary(draft);
                return (
                  <div
                    key={draft.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E8EB] bg-white px-4 py-3.5 transition-colors hover:border-[#C9CED6] dark:border-[#242830] dark:bg-[#14161A] dark:hover:border-[#3A404D]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDraft(draft)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-medium text-[#111315] dark:text-[#F3F4F6]">
                        {summary}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        {meta.label} · {draft.style.cardTheme === 'dark' ? 'Dark' : 'Light'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(draft.id)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#8B929E] transition-colors hover:bg-[#F4F5F7] hover:text-[#111315] dark:text-[#7B8390] dark:hover:bg-[#1F232B] dark:hover:text-[#F3F4F6]"
                      aria-label={`Delete draft ${meta.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </main>
  );
};

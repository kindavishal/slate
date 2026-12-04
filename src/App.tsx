import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { LandingView } from './components/LandingView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StudioView } from './components/StudioView';
import {
  AVATAR_COLORS,
  PLATFORM_META_MAP,
  buildDraftFromAnalyzedImage,
  createBaseDraft,
  syncDraftAcrossPlatforms,
} from './data/presets';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useTheme } from './hooks/useTheme';
import type {
  AnalyzedImageResponse,
  FetchedUrlResponse,
  ImageCropState,
  PlatformId,
  SlateDraft,
} from './types';
import { fetchUrlClientFallback } from './utils/clientUrlFetch';
import {
  chooseSmartCropForImage,
  cropNormalizedBox,
  getPlatformMediaRatio,
  resizeImageForAnalysis,
} from './utils/smartCrop';

const DRAFTS_STORAGE_KEY = 'slate_saved_drafts_v2';

function loadSavedDrafts(): SlateDraft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => createBaseDraft(item as Partial<SlateDraft>));
  } catch {
    return [];
  }
}

export default function App() {
  const [activeDraft, setActiveDraft] = useState<SlateDraft | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SlateDraft[]>(() => loadSavedDrafts());
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const { isInstallable, isIOS, isInstalled } = usePWAInstall();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(savedDrafts.slice(0, 18)));
    } catch {
      // Ignore storage quota errors for large inline images
    }
  }, [savedDrafts]);

  useEffect(() => {
    if (activeDraft) {
      const label = PLATFORM_META_MAP[activeDraft.platform]?.label || 'Studio';
      document.title = `Slate — ${label} Studio`;
    } else {
      document.title = 'Slate — Frame Social Posts from URLs, Media & Text';
    }

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const currentUrl = `${window.location.origin}${window.location.pathname}`;
    if (canonical) {
      canonical.href = currentUrl;
    }
  }, [activeDraft?.platform, Boolean(activeDraft)]);

  const fetchUrlIntoDraft = async (rawUrl: string, mergeIntoExisting: boolean) => {
    setIsFetchingUrl(true);
    setUrlError(null);
    try {
      let data: FetchedUrlResponse | null = null;
      let backendError: string | null = null;

      try {
        const response = await fetch('/api/fetch-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawUrl }),
        });

        const rawText = await response.text();
        let parsed: FetchedUrlResponse | null = null;
        try {
          parsed = rawText ? (JSON.parse(rawText) as FetchedUrlResponse) : null;
        } catch {
          // Non-JSON response (e.g., static host / Vercel 404 "The page could not be found")
          parsed = null;
        }

        if (response.ok && parsed && !parsed.error) {
          data = parsed;
        } else if (parsed?.error && response.status < 500 && response.status !== 404 && response.status !== 405) {
          backendError = parsed.error;
        }
      } catch {
        // Network error talking to /api/fetch-url; fall through to client-side fallback
      }

      if (!data) {
        if (backendError) {
          throw new Error(backendError);
        }
        data = await fetchUrlClientFallback(rawUrl);
      }

      const detected: PlatformId = data.detectedPlatform || 'x';
      let cropState: ImageCropState = {
        mode: 'smart',
        focalX: 0.5,
        focalY: 0.45,
        zoom: 1,
      };
      if (data.image) {
        const chosen = await chooseSmartCropForImage(
          data.image,
          getPlatformMediaRatio(detected),
        );
        cropState = {
          mode: chosen.mode,
          focalX: chosen.focalX,
          focalY: chosen.focalY,
          zoom: chosen.zoom,
        };
      }

      setActiveDraft((prev) => {
        const base =
          mergeIntoExisting && prev
            ? prev
            : createBaseDraft({
                platform: detected,
                sourceUrl: data.url,
              });

        const synced = syncDraftAcrossPlatforms(base, {
          author: data.author || data.siteName || data.domain,
          handle: data.handle,
          title: data.title,
          body: data.body,
          imageUrl: data.image || '',
          avatarUrl: data.avatar || '',
          domain: data.domain,
          subreddit: data.subreddit,
          flair: data.flair,
          timestamp: data.timestamp,
          metrics: data.metrics,
        });

        return {
          ...synced,
          platform: mergeIntoExisting && prev ? prev.platform : detected,
          sourceUrl: data.url,
          crop: cropState,
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch that URL.';
      setUrlError(msg);
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleUploadMedia = (file: File, mergeIntoExisting = false) => {
    setUrlError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;

      if (mergeIntoExisting) {
        const targetPlatform = activeDraft?.platform || 'x';
        const targetCustomAspect = activeDraft?.custom.mediaAspect || '16 / 10';
        const chosen = await chooseSmartCropForImage(
          dataUrl,
          getPlatformMediaRatio(targetPlatform, targetCustomAspect),
        );
        const cropState: ImageCropState = {
          mode: chosen.mode,
          focalX: chosen.focalX,
          focalY: chosen.focalY,
          zoom: chosen.zoom,
        };

        setActiveDraft((prev) => {
          if (!prev) return prev;
          const nextDraft: SlateDraft = {
            ...prev,
            crop: cropState,
          };
          switch (prev.platform) {
            case 'custom':
              nextDraft.custom = { ...prev.custom, mediaUrl: dataUrl };
              break;
            case 'x':
              nextDraft.x = { ...prev.x, mediaUrl: dataUrl };
              break;
            case 'reddit':
              nextDraft.reddit = { ...prev.reddit, mediaUrl: dataUrl };
              break;
            case 'instagram':
              nextDraft.instagram = { ...prev.instagram, mediaMode: 'photo', mediaUrl: dataUrl };
              break;
            case 'linkedin':
              nextDraft.linkedin = { ...prev.linkedin, mediaUrl: dataUrl };
              break;
            case 'facebook':
              nextDraft.facebook = { ...prev.facebook, mediaUrl: dataUrl };
              break;
            case 'threads':
              nextDraft.threads = { ...prev.threads, mediaUrl: dataUrl };
              break;
            case 'bluesky':
              nextDraft.bluesky = { ...prev.bluesky, mediaUrl: dataUrl };
              break;
            default:
              return prev;
          }
          return nextDraft;
        });
        return;
      }

      setIsAnalyzingImage(true);
      try {
        const prepared = await resizeImageForAnalysis(dataUrl, 1600);
        const response = await fetch('/api/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(prepared),
        });

        const rawText = await response.text();
        let parsed: AnalyzedImageResponse | null = null;
        try {
          parsed = rawText ? (JSON.parse(rawText) as AnalyzedImageResponse) : null;
        } catch {
          parsed = null;
        }

        if (!response.ok || !parsed || parsed.error) {
          throw new Error(
            parsed?.error || 'Could not read image details automatically. Opened in Studio for manual framing.',
          );
        }

        const [croppedAvatar, croppedMedia] = await Promise.all([
          parsed.avatarBox ? cropNormalizedBox(dataUrl, parsed.avatarBox, { square: true }) : Promise.resolve(''),
          parsed.isSocialScreenshot
            ? parsed.hasEmbeddedMedia && parsed.embeddedMediaBox
              ? cropNormalizedBox(dataUrl, parsed.embeddedMediaBox)
              : Promise.resolve('')
            : Promise.resolve(dataUrl),
        ]);

        const finalMediaUrl = croppedMedia;
        let cropState: ImageCropState = {
          mode: 'smart',
          focalX: 0.5,
          focalY: 0.45,
          zoom: 1,
        };
        if (finalMediaUrl) {
          const chosen = await chooseSmartCropForImage(
            finalMediaUrl,
            getPlatformMediaRatio(parsed.platform),
          );
          cropState = {
            mode: chosen.mode,
            focalX: chosen.focalX,
            focalY: chosen.focalY,
            zoom: chosen.zoom,
          };
        }

        const nextDraft = buildDraftFromAnalyzedImage(parsed, {
          avatarUrl: croppedAvatar,
          mediaUrl: finalMediaUrl,
          crop: cropState,
        });
        setActiveDraft(nextDraft);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not read image details automatically. Opened in Studio for manual framing.';
        setUrlError(msg);

        // Fallback: open cleanly in Custom frame without slicing the image or using the filename as caption
        const chosen = await chooseSmartCropForImage(dataUrl, getPlatformMediaRatio('custom', '16 / 10'));
        const fallbackDraft = createBaseDraft({
          platform: 'custom',
          style: {
            cardTheme: isDark ? 'dark' : 'light',
            background: isDark
              ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
              : '#F2F3F5',
            cornerRadius: 20,
            padding: 28,
            shadow: true,
            aspectRatio: 'auto',
            fontStyle: 'native',
            exportScale: 3,
          },
          crop: {
            mode: chosen.mode,
            focalX: chosen.focalX,
            focalY: chosen.focalY,
            zoom: chosen.zoom,
          },
          custom: {
            eyebrow: '',
            title: '',
            body: '',
            mediaUrl: dataUrl,
            mediaPosition: 'top',
            mediaAspect: '16 / 10',
            align: 'left',
            showAuthor: false,
            author: '',
            subtitle: '',
            avatarColor: '#111315',
            avatarUrl: '',
            showFooter: false,
            footerLeft: '',
            footerRight: '',
          },
        });
        setActiveDraft(fallbackDraft);
      } finally {
        setIsAnalyzingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitText = (rawText: string, authorInput: string) => {
    setUrlError(null);
    const trimmed = rawText.trim();
    const author = authorInput.trim() || 'Alex Morgan';

    // Smart platform auto-detection (mirrors email threads, Reddit stories, X, LinkedIn)
    let target: PlatformId = 'x';
    if (/(^|\n)(hi |dear |hello |regards,|best,|thanks,|---)/i.test(trimmed)) {
      target = 'email';
    } else if (/^r\/[a-z0-9_]+/i.test(trimmed)) {
      target = 'reddit';
    } else if (trimmed.length > 290) {
      target = 'linkedin';
    }

    const base = createBaseDraft({ platform: target });

    if (target === 'email') {
      const parts = trimmed
        .split(/\n---+\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const messages = parts.map((chunk, i) => ({
        id: `m-${Date.now()}-${i}`,
        sender: i === 0 ? author : 'Reply',
        time: i === 0 ? '10:24 AM' : '1:47 PM',
        recipient: i === 0 ? 'to me' : `to ${author}`,
        avatarColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
        avatarUrl: '',
        body: chunk,
      }));
      const synced = syncDraftAcrossPlatforms(base, { author, body: trimmed });
      setActiveDraft({
        ...synced,
        platform: 'email',
        email: { messages },
      });
      return;
    }

    if (target === 'reddit') {
      const lines = trimmed.split('\n').filter((l) => l.trim() !== '');
      let sub = 'r/discussion';
      if (/^r\/\w+/i.test(lines[0] || '')) {
        sub = lines.shift()!.trim();
      }
      const title = lines.shift() || trimmed.slice(0, 140);
      const body = lines.join('\n\n');
      const synced = syncDraftAcrossPlatforms(base, {
        author,
        subreddit: sub,
        title,
        body,
      });
      setActiveDraft({ ...synced, platform: 'reddit' });
      return;
    }

    const synced = syncDraftAcrossPlatforms(base, {
      author,
      body: trimmed,
    });
    setActiveDraft({ ...synced, platform: target });
  };

  // Support PWA Web Share Target (?url=...&text=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('url') || '';
    const sharedText = params.get('text') || '';
    const urlInText = sharedText.match(/https?:\/\/[^\s]+/)?.[0] || '';
    const detectedUrl = sharedUrl || urlInText;

    if (detectedUrl) {
      void fetchUrlIntoDraft(detectedUrl, false);
      window.history.replaceState({}, '', '/');
    } else if (sharedText) {
      handleSubmitText(sharedText, '');
      window.history.replaceState({}, '', '/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectTemplate = (template: SlateDraft) => {
    setUrlError(null);
    setActiveDraft({
      ...template,
      id: `slate-${Date.now()}`,
      savedAt: Date.now(),
    });
  };

  const handleSaveDraft = (draftToSave: SlateDraft) => {
    setSavedDrafts((prev) => {
      const withoutCurrent = prev.filter((item) => item.id !== draftToSave.id);
      return [draftToSave, ...withoutCurrent];
    });
  };

  const handleDeleteDraft = (id: string) => {
    setSavedDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const showInstallInHeader = !isInstalled && (isInstallable || isIOS);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#FAFAFA] text-[#111315] dark:bg-[#0C0D10] dark:text-[#F3F4F6]">
      {/* Strict 3-Zone Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#EAECEF] bg-[#FAFAFA]/92 backdrop-blur-md dark:border-[#1E222A] dark:bg-[#0C0D10]/92">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActiveDraft(null);
              setUrlError(null);
            }}
            className="text-lg font-semibold tracking-tight text-[#111315] dark:text-[#F3F4F6] whitespace-nowrap shrink-0"
          >
            Slate
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#5F6670] dark:text-[#9CA3AF] md:flex">
            <button
              type="button"
              onClick={() => setActiveDraft(null)}
              className="transition-colors hover:text-[#111315] dark:hover:text-[#F3F4F6] whitespace-nowrap shrink-0"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                if (savedDrafts.length > 0) {
                  setActiveDraft(savedDrafts[0]);
                } else {
                  setActiveDraft(createBaseDraft({ platform: 'custom' }));
                }
              }}
              className="transition-colors hover:text-[#111315] dark:hover:text-[#F3F4F6] whitespace-nowrap shrink-0"
            >
              Studio
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E8EB] bg-white text-[#5F6670] transition-colors hover:bg-[#F4F5F7] hover:text-[#111315] dark:border-[#242830] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:bg-[#1E222A] dark:hover:text-[#F3F4F6] shrink-0"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {showInstallInHeader ? (
              <PWAInstallButton variant="header" />
            ) : activeDraft ? (
              <button
                type="button"
                onClick={() => {
                  setActiveDraft(null);
                  setUrlError(null);
                }}
                className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap shrink-0 min-h-[40px]"
              >
                New Slate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveDraft(createBaseDraft({ platform: 'x' }))}
                className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white whitespace-nowrap shrink-0 min-h-[40px]"
              >
                Open Studio
              </button>
            )}
          </div>
        </div>
      </header>

      {activeDraft ? (
        <StudioView
          draft={activeDraft}
          onChangeDraft={(updater) =>
            setActiveDraft((prev) => (prev ? updater(prev) : prev))
          }
          onBack={() => {
            setActiveDraft(null);
            setUrlError(null);
          }}
          onSaveDraft={handleSaveDraft}
          onRefetchUrl={(url) => fetchUrlIntoDraft(url, true)}
          onUploadMedia={(file) => handleUploadMedia(file, true)}
          isFetchingUrl={isFetchingUrl}
          urlError={urlError}
        />
      ) : (
        <LandingView
          isDark={isDark}
          onSubmitUrl={(url) => fetchUrlIntoDraft(url, false)}
          onUploadMedia={(file) => handleUploadMedia(file, false)}
          onSubmitText={handleSubmitText}
          onSelectTemplate={handleSelectTemplate}
          savedDrafts={savedDrafts}
          onOpenDraft={(draft) => setActiveDraft(draft)}
          onDeleteDraft={handleDeleteDraft}
          isFetchingUrl={isFetchingUrl}
          isAnalyzingImage={isAnalyzingImage}
          urlError={urlError}
          onClearUrlError={() => setUrlError(null)}
        />
      )}

      {!activeDraft && (
        <footer className="mt-auto border-t border-[#EAECEF] bg-[#FAFAFA] dark:border-[#1E222A] dark:bg-[#0C0D10]">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-[#8B929E] dark:text-[#7B8390] sm:flex-row sm:px-6">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#111315] dark:text-[#F3F4F6]">Slate</span>
              <span aria-hidden="true">·</span>
              <span>
                Built by{' '}
                <a
                  href="https://github.com/kindavishal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#5F6670] transition-colors hover:text-[#111315] hover:underline dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
                >
                  @kindavishal
                </a>
              </span>
            </div>
            <a
              href="https://github.com/kindavishal/slate"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#5F6670] transition-colors hover:text-[#111315] hover:underline dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6] whitespace-nowrap shrink-0"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
              </svg>
              <span>GitHub</span>
            </a>
          </div>
        </footer>
      )}

      <OfflineIndicator />
    </div>
  );
}

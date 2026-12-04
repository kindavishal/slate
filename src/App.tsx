import { useEffect, useState } from 'react';
import { LandingView } from './components/LandingView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StudioView } from './components/StudioView';
import { AVATAR_COLORS, createBaseDraft, syncDraftAcrossPlatforms } from './data/presets';
import { usePWAInstall } from './hooks/usePWAInstall';
import type { FetchedUrlResponse, PlatformId, SlateDraft } from './types';
import { analyzeImageFocalPoint } from './utils/smartCrop';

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
  const [urlError, setUrlError] = useState<string | null>(null);
  const { isInstallable, isIOS, isInstalled } = usePWAInstall();

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(savedDrafts.slice(0, 18)));
    } catch {
      // Ignore storage quota errors for large inline images
    }
  }, [savedDrafts]);

  const fetchUrlIntoDraft = async (rawUrl: string, mergeIntoExisting: boolean) => {
    setIsFetchingUrl(true);
    setUrlError(null);
    try {
      const response = await fetch('/api/fetch-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: rawUrl }),
      });
      const data = (await response.json()) as FetchedUrlResponse;
      if (!response.ok || data.error) {
        throw new Error(data.error || 'Could not load post data from that link.');
      }

      let focal = { x: 0.5, y: 0.45 };
      if (data.image) {
        focal = await analyzeImageFocalPoint(data.image);
      }

      const detected: PlatformId = data.detectedPlatform || 'x';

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
          crop: {
            mode: 'smart',
            focalX: focal.x,
            focalY: focal.y,
            zoom: 1,
          },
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

      const focal = await analyzeImageFocalPoint(dataUrl);
      const cleanName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();

      setActiveDraft((prev) => {
        if (mergeIntoExisting && prev) {
          const updated = syncDraftAcrossPlatforms(prev, {
            imageUrl: dataUrl,
          });
          // Preserve current text on the active platform while updating media
          const nextDraft: SlateDraft = {
            ...prev,
            crop: { mode: 'smart', focalX: focal.x, focalY: focal.y, zoom: 1 },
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
              return updated;
          }
          return nextDraft;
        }

        const base = createBaseDraft({ platform: 'instagram' });
        const synced = syncDraftAcrossPlatforms(base, {
          author: 'Alex Morgan',
          body: cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : 'Framed with Slate.',
          imageUrl: dataUrl,
        });
        return {
          ...synced,
          platform: 'instagram',
          crop: { mode: 'smart', focalX: focal.x, focalY: focal.y, zoom: 1 },
        };
      });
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
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#FAFAFA] text-[#111315]">
      {/* Strict 3-Zone Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#EAECEF] bg-[#FAFAFA]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActiveDraft(null);
              setUrlError(null);
            }}
            className="text-lg font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0"
          >
            Slate
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#5F6670] md:flex">
            <button
              type="button"
              onClick={() => setActiveDraft(null)}
              className="transition-colors hover:text-[#111315] whitespace-nowrap shrink-0"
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
              className="transition-colors hover:text-[#111315] whitespace-nowrap shrink-0"
            >
              Studio
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {showInstallInHeader ? (
              <PWAInstallButton variant="header" />
            ) : activeDraft ? (
              <button
                type="button"
                onClick={() => {
                  setActiveDraft(null);
                  setUrlError(null);
                }}
                className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] whitespace-nowrap shrink-0 min-h-[40px]"
              >
                New Slate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveDraft(createBaseDraft({ platform: 'x' }))}
                className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] whitespace-nowrap shrink-0 min-h-[40px]"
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
          onSubmitUrl={(url) => fetchUrlIntoDraft(url, false)}
          onUploadMedia={(file) => handleUploadMedia(file, false)}
          onSubmitText={handleSubmitText}
          onSelectTemplate={handleSelectTemplate}
          savedDrafts={savedDrafts}
          onOpenDraft={(draft) => setActiveDraft(draft)}
          onDeleteDraft={handleDeleteDraft}
          isFetchingUrl={isFetchingUrl}
          urlError={urlError}
          onClearUrlError={() => setUrlError(null)}
        />
      )}

      {!activeDraft && (
        <footer className="mt-auto border-t border-[#EAECEF] bg-[#FAFAFA]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 text-xs text-[#8B929E] sm:px-6">
            <span>Slate</span>
            <span>Minimal social framing</span>
          </div>
        </footer>
      )}

      <OfflineIndicator />
    </div>
  );
}

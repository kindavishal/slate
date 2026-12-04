import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalyzedEmailMessage,
  AnalyzedImageResponse,
  CardTheme,
  NormalizedBox,
  PlatformId,
  VerifiedBadgeType,
} from '../../src/types.ts';

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const VALID_PLATFORMS = new Set<PlatformId>([
  'custom',
  'x',
  'reddit',
  'instagram',
  'linkedin',
  'facebook',
  'threads',
  'email',
  'bluesky',
]);

const MAX_BASE64_LENGTH = 11_000_000; // ~8 MB decoded

function sanitizeString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeBox(raw: unknown): NormalizedBox | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((n) => (typeof n === 'number' && Number.isFinite(n) ? n : Number.NaN));
  if (nums.some((n) => Number.isNaN(n))) return null;
  const [ymin, xmin, ymax, xmax] = nums.map((n) => Math.max(0, Math.min(1000, Math.round(n))));
  if (ymax - ymin < 12 || xmax - xmin < 12) return null;
  return [ymin, xmin, ymax, xmax];
}

function sanitizeEmailMessages(raw: unknown): AnalyzedEmailMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const body = sanitizeString(obj.body, 3000);
      const sender = sanitizeString(obj.sender, 120);
      if (!body && !sender) return null;
      return {
        sender: sender || 'Sender',
        recipient: sanitizeString(obj.recipient, 120) || 'to me',
        time: sanitizeString(obj.time, 60) || '',
        body,
      };
    })
    .filter((item): item is AnalyzedEmailMessage => item !== null)
    .slice(0, 6);
}

const IMAGE_ANALYSIS_PROMPT = `You are a precision UI and visual content extractor for a social post framing studio called Slate.
Carefully inspect the uploaded image and return structured JSON matching the schema.

First, decide whether this image is a screenshot/capture of a social media post or email ("isSocialScreenshot": true), OR a standalone photograph/artwork/graphic/product shot ("isSocialScreenshot": false).

RULES WHEN isSocialScreenshot IS TRUE:
1. Identify the exact "platform":
   - "x" for X / Twitter posts (handle starting with @, X/Grok/bookmark/repost icons, Views count, blue or gold checkmark).
   - "reddit" for Reddit posts (r/subreddit, u/author, upvote/downvote pill, flair).
   - "instagram" for Instagram posts (username header, photo, heart/comment/send/bookmark icons, "X likes", caption).
   - "linkedin" for LinkedIn posts (author headline, 1st/2nd/3rd degree, "+ Follow", reactions/comments/reposts).
   - "facebook" for Facebook posts (globe icon, Like/Comment/Share bar).
   - "threads" for Threads posts (vertical reply line under avatar, username, heart/reply/repost/share icons).
   - "bluesky" for Bluesky posts (.bsky.social or domain handle, butterfly icon, reposts/quotes/likes).
   - "email" for email screenshots (sender, recipient like "to me", timestamp, email body/replies -> populate emailMessages).
   - "custom" if it is a quote card or unknown platform UI.
2. Detect "cardTheme": "dark" if the post background is dark/black/charcoal, "light" if white/light gray.
3. Extract ALL visible text and metadata VERBATIM with 100% accuracy:
   - "author": exact display name (e.g. "Telegram Messenger").
   - "handle": exact username/handle (e.g. "@telegram", "u/someone", "kilnandform").
   - "verified": inspect the exact badge color next to the name — return "gold" for yellow/gold checkmarks (official business/org accounts on X), "blue" for blue checkmarks, or "none" if no badge is shown.
   - "body": exact verbatim post text or caption, preserving @mentions, #hashtags, punctuation, emojis, and line breaks. Do NOT add extra commentary. Do NOT include UI chrome like "Relevant", "View quotes", "Translate post", or engagement numbers inside body.
   - "timestamp": exact date/time shown (e.g. "9:20 PM · Dec 4, 2026" or "4h ago"). If views appear next to timestamp like "9:20 PM · Dec 4, 2026 · 42.9K Views", put ONLY "9:20 PM · Dec 4, 2026" in timestamp and put "42.9K" in metrics.views.
   - "metrics": extract visible numbers cleanly (e.g. replies "113", reposts "92", likes "958", views "42.9K", upvotes "4.8k", comments "312"). Use empty string "" for metrics not visible in the screenshot.
   - "avatarBox": if the author's profile avatar image is visible, return its tight bounding box [ymin, xmin, ymax, xmax] normalized 0 to 1000. Otherwise return an empty array [].
   - "hasEmbeddedMedia": set to TRUE ONLY if the social post itself contains an attached photograph, image, meme, chart, or video thumbnail INSIDE the post content area. Set to FALSE for text-only posts (even if there is a profile avatar or icons!).
   - "embeddedMediaBox": ONLY when hasEmbeddedMedia is true, return the tight bounding box [ymin, xmin, ymax, xmax] (0 to 1000) around ONLY the attached photo/media inside the post (excluding the post header, text, and footer). When hasEmbeddedMedia is false, return [].

RULES WHEN isSocialScreenshot IS FALSE (standalone photo, graphic, product shot, artwork):
1. Set "platform" to "instagram" for photography/portraits/lifestyle/square-ish images, or "custom" for wide editorial graphics/screenshots of non-social apps.
2. Set "cardTheme" to "dark" if the image is predominantly moody/dark, else "light".
3. Set "body" to a natural, concise 1-sentence caption that accurately describes the image (or transcribes prominent text if it is a quote/poster graphic). NEVER mention filenames.
4. Set "hasEmbeddedMedia" to true, "embeddedMediaBox" to [], "avatarBox" to [], and leave unseen fields (author, handle, location, timestamp, metrics) as empty strings "".`;

export async function analyzeUploadedImage(params: {
  imageBase64: string;
  mimeType: string;
}): Promise<AnalyzedImageResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const normalizedMime = params.mimeType.trim().toLowerCase() === 'image/jpg'
    ? 'image/jpeg'
    : params.mimeType.trim().toLowerCase();

  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    throw new Error('Unsupported image format. Please upload a PNG, JPEG, WebP, or GIF image.');
  }

  const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length > MAX_BASE64_LENGTH) {
    throw new Error('Image payload is empty or exceeds the maximum supported size.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      isSocialScreenshot: { type: Type.BOOLEAN },
      platform: {
        type: Type.STRING,
        enum: [
          'x',
          'reddit',
          'instagram',
          'linkedin',
          'facebook',
          'threads',
          'email',
          'bluesky',
          'custom',
        ],
      },
      cardTheme: { type: Type.STRING, enum: ['light', 'dark'] },
      author: { type: Type.STRING },
      handle: { type: Type.STRING },
      verified: { type: Type.STRING, enum: ['none', 'blue', 'gold'] },
      headline: { type: Type.STRING },
      degree: { type: Type.STRING },
      location: { type: Type.STRING },
      subreddit: { type: Type.STRING },
      flair: { type: Type.STRING },
      title: {
        type: Type.STRING,
        description:
          'Separate headline/title ONLY if the platform has one (e.g. Reddit title). Empty string "" for X, Instagram, Threads, Bluesky, and standard posts. Never summarize the post here.',
      },
      body: {
        type: Type.STRING,
        description: 'Exact verbatim post text/caption without UI labels or engagement counts.',
      },
      timestamp: {
        type: Type.STRING,
        description: 'Exact timestamp/date string shown (e.g. "9:20 PM · Dec 4, 2026"), excluding views.',
      },
      linkDomain: { type: Type.STRING },
      linkTitle: { type: Type.STRING },
      metrics: {
        type: Type.OBJECT,
        description: 'All visible numeric engagement counts from the post action bar or stats row.',
        properties: {
          replies: { type: Type.STRING, description: 'Reply count (e.g. "113") or ""' },
          reposts: { type: Type.STRING, description: 'Repost/retweet count (e.g. "92") or ""' },
          likes: { type: Type.STRING, description: 'Like/heart/reaction count (e.g. "958") or ""' },
          views: { type: Type.STRING, description: 'View count (e.g. "42.9K") or ""' },
          upvotes: { type: Type.STRING, description: 'Reddit upvote score or ""' },
          comments: { type: Type.STRING, description: 'Comment count or ""' },
          shares: { type: Type.STRING, description: 'Share count or ""' },
          quotes: { type: Type.STRING, description: 'Quote count or ""' },
        },
        required: ['replies', 'reposts', 'likes', 'views', 'upvotes', 'comments', 'shares', 'quotes'],
      },
      emailMessages: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            sender: { type: Type.STRING },
            recipient: { type: Type.STRING },
            time: { type: Type.STRING },
            body: { type: Type.STRING },
          },
        },
      },
      avatarBox: {
        type: Type.ARRAY,
        description: 'Tight [ymin, xmin, ymax, xmax] (0..1000) bounding box around the author avatar, or []',
        items: { type: Type.INTEGER },
      },
      hasEmbeddedMedia: { type: Type.BOOLEAN },
      embeddedMediaBox: {
        type: Type.ARRAY,
        items: { type: Type.INTEGER },
      },
    },
    required: [
      'isSocialScreenshot',
      'platform',
      'cardTheme',
      'author',
      'handle',
      'verified',
      'title',
      'body',
      'timestamp',
      'metrics',
      'avatarBox',
      'hasEmbeddedMedia',
    ],
  };

  const contents = [
    {
      inlineData: {
        mimeType: normalizedMime,
        data: cleanBase64,
      },
    },
    { text: IMAGE_ANALYSIS_PROMPT },
  ];

  const isTransientError = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : String(err);
    return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|temporarily/i.test(msg);
  };

  const attempts: Array<{ model: string; useThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 650 },
    { model: 'gemini-3.1-flash-lite', useThinking: false, delayMs: 200 },
  ];

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          ...(attempt.useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      break;
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        break;
      }
    }
  }

  if (!response) {
    if (isTransientError(lastError)) {
      throw new Error('Image reading service is temporarily busy. Please try again in a moment.');
    }
    const rawMsg = lastError instanceof Error ? lastError.message : 'Unable to analyze the uploaded image.';
    try {
      const parsedErr = JSON.parse(rawMsg) as { error?: { message?: string } };
      if (parsedErr?.error?.message) {
        throw new Error(parsedErr.error.message);
      }
    } catch (inner) {
      if (inner instanceof Error && inner.message !== rawMsg && !rawMsg.trim().startsWith('{')) {
        throw inner;
      }
    }
    throw new Error('Could not read the uploaded image automatically.');
  }

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Could not read text or layout from the uploaded image.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('Image analysis returned an unexpected response format.');
  }

  const rawPlatform = sanitizeString(parsed.platform, 24).toLowerCase() as PlatformId;
  const platform: PlatformId = VALID_PLATFORMS.has(rawPlatform) ? rawPlatform : 'custom';

  const rawTheme = sanitizeString(parsed.cardTheme, 12).toLowerCase();
  const cardTheme: CardTheme = rawTheme === 'dark' ? 'dark' : 'light';

  const rawVerified = sanitizeString(parsed.verified, 12).toLowerCase();
  const verified: VerifiedBadgeType =
    rawVerified === 'gold' ? 'gold' : rawVerified === 'blue' ? 'blue' : 'none';

  const rawMetrics =
    parsed.metrics && typeof parsed.metrics === 'object'
      ? (parsed.metrics as Record<string, unknown>)
      : {};

  const isSocialScreenshot = Boolean(parsed.isSocialScreenshot);
  const hasEmbeddedMedia = Boolean(parsed.hasEmbeddedMedia);

  return {
    isSocialScreenshot,
    platform,
    cardTheme,
    author: sanitizeString(parsed.author, 160),
    handle: sanitizeString(parsed.handle, 120),
    verified,
    headline: sanitizeString(parsed.headline, 240),
    degree: sanitizeString(parsed.degree, 32),
    location: sanitizeString(parsed.location, 120),
    subreddit: sanitizeString(parsed.subreddit, 80),
    flair: sanitizeString(parsed.flair, 60),
    title: sanitizeString(parsed.title, 300),
    body: sanitizeString(parsed.body, 4000),
    timestamp: sanitizeString(parsed.timestamp, 100),
    linkDomain: sanitizeString(parsed.linkDomain, 160),
    linkTitle: sanitizeString(parsed.linkTitle, 240),
    metrics: {
      replies: sanitizeString(rawMetrics.replies, 40),
      reposts: sanitizeString(rawMetrics.reposts, 40),
      likes: sanitizeString(rawMetrics.likes, 40),
      views: sanitizeString(rawMetrics.views, 40),
      upvotes: sanitizeString(rawMetrics.upvotes, 40),
      comments: sanitizeString(rawMetrics.comments, 40),
      shares: sanitizeString(rawMetrics.shares, 40),
      quotes: sanitizeString(rawMetrics.quotes, 40),
    },
    emailMessages: sanitizeEmailMessages(parsed.emailMessages),
    avatarBox: sanitizeBox(parsed.avatarBox),
    hasEmbeddedMedia,
    embeddedMediaBox: hasEmbeddedMedia ? sanitizeBox(parsed.embeddedMediaBox) : null,
  };
}
